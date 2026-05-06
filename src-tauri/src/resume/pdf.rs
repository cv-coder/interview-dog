use pdf_extract;

pub fn extract_text(file_path: &str) -> Result<String, Box<dyn std::error::Error>> {
    let text = pdf_extract::extract_text(file_path)?;
    // Clean up excessive whitespace
    let cleaned: String = text
        .lines()
        .map(|line| line.trim())
        .filter(|line| !line.is_empty())
        .collect::<Vec<&str>>()
        .join("\n");
    Ok(cleaned)
}
