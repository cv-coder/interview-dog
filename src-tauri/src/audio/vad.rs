/// Voice Activity Detection based on RMS energy threshold + silence duration.
pub struct VoiceActivityDetector {
    sample_rate: usize,
    threshold: f32,
    silence_duration_ms: u64,
    // Internal state
    is_speaking: bool,
    buffer: Vec<f32>,
    silence_samples: usize,
    silence_threshold_samples: usize,
}

impl VoiceActivityDetector {
    pub fn new(sample_rate: usize, threshold: f32, silence_duration_ms: u64) -> Self {
        let silence_threshold_samples =
            (sample_rate as u64 * silence_duration_ms / 1000) as usize;

        Self {
            sample_rate,
            threshold,
            silence_duration_ms,
            is_speaking: false,
            buffer: Vec::new(),
            silence_samples: 0,
            silence_threshold_samples,
        }
    }

    /// Process incoming audio samples.
    /// Returns Some(audio_segment) when a complete speech segment is detected.
    pub fn process(&mut self, samples: &[f32]) -> Option<Vec<f32>> {
        let rms = calculate_rms(samples);

        if rms > self.threshold {
            // Voice detected
            if !self.is_speaking {
                self.is_speaking = true;
                self.buffer.clear();
            }
            self.silence_samples = 0;
            self.buffer.extend_from_slice(samples);
        } else if self.is_speaking {
            // Silence during speech - might be a pause
            self.silence_samples += samples.len();
            self.buffer.extend_from_slice(samples);

            if self.silence_samples >= self.silence_threshold_samples {
                // Speech ended - return the segment
                self.is_speaking = false;
                self.silence_samples = 0;

                // Trim trailing silence
                let trim_len = self.buffer.len().saturating_sub(self.silence_threshold_samples);
                if trim_len > self.sample_rate / 4 {
                    // Only return if segment is > 250ms
                    let segment = self.buffer[..trim_len].to_vec();
                    self.buffer.clear();
                    return Some(segment);
                }
                self.buffer.clear();
            }
        }

        // Prevent buffer from growing indefinitely (max 30 seconds)
        let max_samples = self.sample_rate * 30;
        if self.buffer.len() > max_samples {
            let segment = std::mem::take(&mut self.buffer);
            self.is_speaking = false;
            self.silence_samples = 0;
            return Some(segment);
        }

        None
    }
}

fn calculate_rms(samples: &[f32]) -> f32 {
    if samples.is_empty() {
        return 0.0;
    }
    let sum_sq: f32 = samples.iter().map(|s| s * s).sum();
    (sum_sq / samples.len() as f32).sqrt()
}
