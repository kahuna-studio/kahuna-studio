use ron::ser::{PrettyConfig, to_string_pretty};
use std::borrow::Cow;

use kahuna_compiler::ast::basics::File;

pub fn serialize_to_ron(parsed: &File) -> String {
    let actual_ron = to_string_pretty(
        &parsed,
        PrettyConfig::default()
            .struct_names(true)
            .indentor(Cow::Borrowed("  "))
            .new_line(Cow::Borrowed("\n")))
    .unwrap();
    actual_ron
}
