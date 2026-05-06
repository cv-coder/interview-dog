use hound::{WavSpec, WavWriter};
use std::io::Cursor;

/// Encode f32 samples to WAV format (16-bit PCM, mono).
pub fn encode_wav(samples: &[f32], sample_rate: u32) -> Vec<u8> {
    let spec = WavSpec {
        channels: 1,
        sample_rate,
        bits_per_sample: 16,
        sample_format: hound::SampleFormat::Int,
    };

    let mut buffer = Cursor::new(Vec::new());
    {
        let mut writer = WavWriter::new(&mut buffer, spec).unwrap();
        for &sample in samples {
            // Clamp and convert to i16
            let clamped = sample.clamp(-1.0, 1.0);
            let i16_sample = (clamped * 32767.0) as i16;
            writer.write_sample(i16_sample).unwrap();
        }
        writer.finalize().unwrap();
    }

    buffer.into_inner()
}
