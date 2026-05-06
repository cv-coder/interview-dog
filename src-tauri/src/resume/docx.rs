use quick_xml::events::Event;
use quick_xml::Reader;
use std::fs::File;
use std::io::Read;
use zip::ZipArchive;

pub fn extract_text(file_path: &str) -> Result<String, Box<dyn std::error::Error>> {
    let file = File::open(file_path)?;
    let mut archive = ZipArchive::new(file)?;

    // DOCX stores content in word/document.xml
    let mut doc_xml = String::new();
    {
        let mut doc_file = archive.by_name("word/document.xml")?;
        doc_file.read_to_string(&mut doc_xml)?;
    }

    // Parse XML and extract text content
    let mut reader = Reader::from_str(&doc_xml);
    let mut text = String::new();
    let mut in_text = false;
    let mut in_paragraph = false;
    let mut buf = Vec::new();

    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(e)) | Ok(Event::Empty(e)) => {
                let name = e.name();
                let local = name.as_ref();
                if local == b"w:t" {
                    in_text = true;
                } else if local == b"w:p" {
                    if in_paragraph {
                        text.push('\n');
                    }
                    in_paragraph = true;
                }
            }
            Ok(Event::Text(e)) => {
                if in_text {
                    if let Ok(t) = e.unescape() {
                        text.push_str(&t);
                    }
                }
            }
            Ok(Event::End(e)) => {
                let name = e.name();
                let local = name.as_ref();
                if local == b"w:t" {
                    in_text = false;
                }
            }
            Ok(Event::Eof) => break,
            Err(e) => return Err(format!("XML parse error: {}", e).into()),
            _ => {}
        }
        buf.clear();
    }

    Ok(text.trim().to_string())
}
