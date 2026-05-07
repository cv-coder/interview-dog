use super::vad::VoiceActivityDetector;
use super::encoder;
use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use serde::Serialize;
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::Emitter;

static CAPTURING: AtomicBool = AtomicBool::new(false);

#[derive(Debug, Clone, Copy)]
pub enum CaptureSource {
    Microphone,
    System,
    Both,
}

#[derive(Clone, Serialize)]
pub struct AudioSegment {
    pub source: String,
    pub data: String, // base64 encoded WAV
    pub duration_ms: u64,
}

pub fn start_capture(window: tauri::Window, source: CaptureSource) -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    if CAPTURING.load(Ordering::SeqCst) {
        return Ok(());
    }
    CAPTURING.store(true, Ordering::SeqCst);

    match source {
        CaptureSource::Microphone => {
            start_microphone_capture(window)?;
        }
        CaptureSource::System => {
            start_system_capture(window)?;
        }
        CaptureSource::Both => {
            let window2 = window.clone();
            start_microphone_capture(window)?;
            start_system_capture(window2)?;
        }
    }

    Ok(())
}

pub fn stop_capture() -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    CAPTURING.store(false, Ordering::SeqCst);
    Ok(())
}

fn start_microphone_capture(window: tauri::Window) -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    let win = window.clone();
    std::thread::spawn(move || {
        if let Err(e) = run_microphone_capture(window) {
            eprintln!("Microphone capture error: {}", e);
            let _ = win.emit("audio-capture-error", e.to_string());
        }
    });
    Ok(())
}

fn run_microphone_capture(window: tauri::Window) -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    let host = cpal::default_host();
    let device = host
        .default_input_device()
        .ok_or("No input device found")?;

    // 使用设备支持的默认配置，避免采样率不匹配
    let supported = device.default_input_config()?;
    let device_sample_rate = supported.sample_rate().0;
    let device_channels = supported.channels() as usize;

    eprintln!("Microphone: sample_rate={}, channels={}", device_sample_rate, device_channels);

    let config = supported.into();
    let target_sample_rate = 16000u32;

    let mut vad = VoiceActivityDetector::new(target_sample_rate as usize, 0.01, 1500);
    let window_clone = window.clone();
    let mut resample_buf: Vec<f32> = Vec::new();

    let stream = device.build_input_stream(
        &config,
        move |data: &[f32], _: &cpal::InputCallbackInfo| {
            if !CAPTURING.load(Ordering::SeqCst) {
                return;
            }
            // 混合多声道为单声道
            let mono: Vec<f32> = if device_channels > 1 {
                data.chunks(device_channels)
                    .map(|ch| ch.iter().sum::<f32>() / device_channels as f32)
                    .collect()
            } else {
                data.to_vec()
            };
            // 线性重采样到 16000Hz
            let resampled = if device_sample_rate != target_sample_rate {
                let ratio = target_sample_rate as f64 / device_sample_rate as f64;
                let out_len = (mono.len() as f64 * ratio) as usize;
                (0..out_len).map(|i| {
                    let src = i as f64 / ratio;
                    let idx = src as usize;
                    let frac = (src - idx as f64) as f32;
                    let a = mono.get(idx).copied().unwrap_or(0.0);
                    let b = mono.get(idx + 1).copied().unwrap_or(0.0);
                    a + (b - a) * frac
                }).collect::<Vec<f32>>()
            } else {
                mono
            };

            resample_buf.extend_from_slice(&resampled);

            // 每积累 512 个样本送给 VAD
            while resample_buf.len() >= 512 {
                let chunk: Vec<f32> = resample_buf.drain(..512).collect();
                if let Some(segment_samples) = vad.process(&chunk) {
                    let wav_data = encoder::encode_wav(&segment_samples, target_sample_rate);
                    let base64_data = base64::Engine::encode(
                        &base64::engine::general_purpose::STANDARD,
                        &wav_data,
                    );
                    let duration_ms = (segment_samples.len() as u64 * 1000) / target_sample_rate as u64;
                    let segment = AudioSegment {
                        source: "microphone".to_string(),
                        data: base64_data,
                        duration_ms,
                    };
                    let _ = window_clone.emit("audio-segment", &segment);
                }
            }
        },
        |err| eprintln!("Microphone stream error: {}", err),
        None,
    )?;

    stream.play()?;
    eprintln!("Microphone capture started");

    // Keep stream alive until capture stops
    while CAPTURING.load(Ordering::SeqCst) {
        std::thread::sleep(std::time::Duration::from_millis(100));
    }

    eprintln!("Microphone capture stopped");
    Ok(())
}

fn start_system_capture(window: tauri::Window) -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    std::thread::spawn(move || {
        if let Err(e) = run_system_capture(window) {
            eprintln!("System capture error: {}", e);
        }
    });
    Ok(())
}

#[cfg(windows)]
fn run_system_capture(window: tauri::Window) -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    use windows::Win32::Media::Audio::*;
    use windows::Win32::System::Com::*;

    unsafe {
        // Initialize COM
        CoInitializeEx(None, COINIT_MULTITHREADED).ok()?;

        // Get default audio endpoint (output device for loopback)
        let enumerator: IMMDeviceEnumerator =
            CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?;
        let device = enumerator.GetDefaultAudioEndpoint(eRender, eConsole)?;

        // Activate audio client
        let audio_client: IAudioClient = device.Activate(CLSCTX_ALL, None)?;

        // Get mix format
        let mix_format = audio_client.GetMixFormat()?;
        let format = &*mix_format;

        let sample_rate = format.nSamplesPerSec;
        let channels = format.nChannels;
        let bits_per_sample = format.wBitsPerSample;

        // Initialize in loopback mode
        audio_client.Initialize(
            AUDCLNT_SHAREMODE_SHARED,
            AUDCLNT_STREAMFLAGS_LOOPBACK,
            10_000_000, // 1 second buffer (100ns units)
            0,
            mix_format,
            None,
        )?;

        let capture_client: IAudioCaptureClient = audio_client.GetService()?;
        audio_client.Start()?;

        let mut vad = VoiceActivityDetector::new(16000, 0.02, 1500);
        let mut resample_buffer: Vec<f32> = Vec::new();

        while CAPTURING.load(Ordering::SeqCst) {
            std::thread::sleep(std::time::Duration::from_millis(50));

            let mut packet_length = capture_client.GetNextPacketSize()?;

            while packet_length > 0 {
                let mut buffer = std::ptr::null_mut();
                let mut num_frames = 0u32;
                let mut flags = 0u32;

                capture_client.GetBuffer(
                    &mut buffer,
                    &mut num_frames,
                    &mut flags,
                    None,
                    None,
                )?;

                if num_frames > 0 && !buffer.is_null() {
                    // Convert captured audio to f32 mono 16kHz
                    let samples = convert_to_f32_mono(
                        buffer,
                        num_frames as usize,
                        channels as usize,
                        bits_per_sample as usize,
                        flags,
                    );

                    // Resample to 16kHz if needed
                    let resampled = if sample_rate != 16000 {
                        simple_resample(&samples, sample_rate as usize, 16000)
                    } else {
                        samples
                    };

                    // Feed into VAD
                    if let Some(segment_samples) = vad.process(&resampled) {
                        let wav_data = encoder::encode_wav(&segment_samples, 16000);
                        let base64_data = base64::Engine::encode(
                            &base64::engine::general_purpose::STANDARD,
                            &wav_data,
                        );
                        let duration_ms = (segment_samples.len() as u64 * 1000) / 16000;
                        let segment = AudioSegment {
                            source: "system".to_string(),
                            data: base64_data,
                            duration_ms,
                        };
                        let _ = window.emit("audio-segment", &segment);
                    }
                }

                capture_client.ReleaseBuffer(num_frames)?;
                packet_length = capture_client.GetNextPacketSize()?;
            }
        }

        audio_client.Stop()?;
        CoUninitialize();
    }

    Ok(())
}

#[cfg(not(windows))]
fn run_system_capture(_window: tauri::Window) -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    Err("System audio capture is only supported on Windows".into())
}

#[cfg(windows)]
unsafe fn convert_to_f32_mono(
    buffer: *mut u8,
    num_frames: usize,
    channels: usize,
    bits_per_sample: usize,
    flags: u32,
) -> Vec<f32> {
    use windows::Win32::Media::Audio::AUDCLNT_BUFFERFLAGS_SILENT;

    if flags & AUDCLNT_BUFFERFLAGS_SILENT.0 as u32 != 0 {
        return vec![0.0; num_frames];
    }

    let mut mono_samples = Vec::with_capacity(num_frames);

    match bits_per_sample {
        32 => {
            // Float32 format (most common for WASAPI)
            let float_buffer = buffer as *const f32;
            for i in 0..num_frames {
                let mut sum = 0.0f32;
                for ch in 0..channels {
                    sum += *float_buffer.add(i * channels + ch);
                }
                mono_samples.push(sum / channels as f32);
            }
        }
        16 => {
            // Int16 format
            let i16_buffer = buffer as *const i16;
            for i in 0..num_frames {
                let mut sum = 0.0f32;
                for ch in 0..channels {
                    let sample = *i16_buffer.add(i * channels + ch);
                    sum += sample as f32 / 32768.0;
                }
                mono_samples.push(sum / channels as f32);
            }
        }
        _ => {
            return vec![0.0; num_frames];
        }
    }

    mono_samples
}

fn simple_resample(input: &[f32], from_rate: usize, to_rate: usize) -> Vec<f32> {
    if from_rate == to_rate {
        return input.to_vec();
    }

    let ratio = from_rate as f64 / to_rate as f64;
    let output_len = (input.len() as f64 / ratio) as usize;
    let mut output = Vec::with_capacity(output_len);

    for i in 0..output_len {
        let src_idx = i as f64 * ratio;
        let idx = src_idx as usize;
        let frac = src_idx - idx as f64;

        if idx + 1 < input.len() {
            let sample = input[idx] as f64 * (1.0 - frac) + input[idx + 1] as f64 * frac;
            output.push(sample as f32);
        } else if idx < input.len() {
            output.push(input[idx]);
        }
    }

    output
}
