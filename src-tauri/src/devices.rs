//! The audio and MIDI devices of this machine: their names for the device settings, and the selected
//! ones for the compiler.
//!
//! The instrument selects a device by its exact name, so the names are those `kahuna-runtime` lists.

use serde::{Deserialize, Serialize};

/// The names of all devices that can be selected, by kind. Serialized with the same keys that
/// the settings use.
#[derive(Debug, Default, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DeviceLists {
    pub audio_input: Vec<String>,
    pub audio_output: Vec<String>,
    pub midi_input: Vec<String>,
    pub midi_output: Vec<String>,
}

/// Lists the devices of this machine. A kind whose system API fails is listed as empty, so one
/// broken driver does not hide the other devices.
pub fn list_devices() -> DeviceLists {
    DeviceLists {
        audio_input: listed(kahuna_runtime::list_audio_inputs()),
        audio_output: listed(kahuna_runtime::list_audio_outputs()),
        midi_input: listed(kahuna_runtime::list_midi_inputs()),
        midi_output: listed(kahuna_runtime::list_midi_outputs()),
    }
}

/// The devices selected in the settings. Without one, audio uses the system default and MIDI nothing.
#[derive(Debug, Clone, Default, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SelectedDevices {
    pub audio_output: Option<String>,
    pub audio_input: Option<String>,
    pub midi_input: Option<String>,
    pub midi_output: Option<String>,
}

impl SelectedDevices {
    /// The device options of `kahuna-compiler live`.
    pub fn live_options(&self) -> Vec<String> {
        let audio = [("--audio-output", &self.audio_output), ("--audio-input", &self.audio_input)]
            .into_iter()
            .filter_map(|(option, name)| name.as_ref().map(|name| format!("{option}={name}")));
        let midi = [("midi-input", &self.midi_input), ("midi-output", &self.midi_output)]
            .into_iter()
            .map(|(option, name)| match name {
                Some(name) => format!("--{option}={name}"),
                None => format!("--no-{option}"),
            });
        audio.chain(midi).collect()
    }
}

fn listed(names: Result<Vec<String>, kahuna_runtime::RuntimeError>) -> Vec<String> {
    unique_sorted(names.unwrap_or_default())
}

fn unique_sorted(mut names: Vec<String>) -> Vec<String> {
    names.retain(|name| !name.is_empty());
    names.sort();
    names.dedup();
    names
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sorts_names_and_removes_duplicates() {
        let names = vec!["b".to_string(), "a".to_string(), "b".to_string()];

        assert_eq!(unique_sorted(names), vec!["a".to_string(), "b".to_string()]);
    }

    #[test]
    fn selected_devices_are_named_and_unselected_midi_is_turned_off() {
        let devices = SelectedDevices {
            audio_output: Some("USB Audio".to_string()),
            midi_input: Some("Keys".to_string()),
            ..SelectedDevices::default()
        };

        assert_eq!(devices.live_options(), ["--audio-output=USB Audio", "--midi-input=Keys", "--no-midi-output"]);
    }

    #[test]
    fn the_settings_are_read_with_their_keys() {
        let devices: SelectedDevices =
            serde_json::from_value(serde_json::json!({ "audioInput": "Mic", "midiOutput": null })).unwrap();

        assert_eq!(devices, SelectedDevices { audio_input: Some("Mic".to_string()), ..SelectedDevices::default() });
    }

    #[test]
    fn serializes_with_the_keys_of_the_settings() {
        let lists = DeviceLists { audio_output: vec!["Speakers".to_string()], ..DeviceLists::default() };

        let json = serde_json::to_value(&lists).unwrap();

        assert_eq!(json["audioOutput"], serde_json::json!(["Speakers"]));
        assert_eq!(json["midiInput"], serde_json::json!([]));
    }
}
