mod pdf;
mod docx;

use std::path::Path;

pub fn parse_file(file_path: &str) -> Result<String, Box<dyn std::error::Error>> {
    let path = Path::new(file_path);
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_lowercase();

    match ext.as_str() {
        "pdf" => pdf::extract_text(file_path),
        "docx" => docx::extract_text(file_path),
        "txt" | "md" => {
            let content = std::fs::read_to_string(file_path)?;
            Ok(content)
        }
        _ => Err(format!("Unsupported file format: .{}", ext).into()),
    }
}
