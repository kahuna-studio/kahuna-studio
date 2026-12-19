//! Names of the audio and MIDI devices of this machine, for the device settings.
//!
//! The runtime selects a device by its exact name, so the names are listed here the same way
//! (`cpal` device names, MIDI port names).

use cpal::traits::{DeviceTrait, HostTrait};
use midir::{MidiInput, MidiOutput};
use serde::Serialize;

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
    let (audio_input, audio_output) = list_audio_devices();
    DeviceLists {
        audio_input,
        audio_output,
        midi_input: list_midi_inputs(),
        midi_output: list_midi_outputs(),
    }
}

fn list_audio_devices() -> (Vec<String>, Vec<String>) {
    let host = cpal::default_host();
    let inputs = host.input_devices().map(|devices| device_names(devices)).unwrap_or_default();
    let outputs = host.output_devices().map(|devices| device_names(devices)).unwrap_or_default();
    (inputs, outputs)
}

fn device_names(devices: impl Iterator<Item = cpal::Device>) -> Vec<String> {
    unique_sorted(devices.filter_map(|device| device.name().ok()).collect())
}

fn list_midi_inputs() -> Vec<String> {
    let Ok(midi) = MidiInput::new("kahuna-studio-list") else {
        return Vec::new();
    };
    let names = midi.ports().iter().filter_map(|port| midi.port_name(port).ok()).collect();
    unique_sorted(names)
}

fn list_midi_outputs() -> Vec<String> {
    let Ok(midi) = MidiOutput::new("kahuna-studio-list") else {
        return Vec::new();
    };
    let names = midi.ports().iter().filter_map(|port| midi.port_name(port).ok()).collect();
    unique_sorted(names)
}

fn unique_sorted(mut names: Vec<String>) -> Vec<String> {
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
    fn serializes_with_the_keys_of_the_settings() {
        let lists = DeviceLists { audio_output: vec!["Speakers".to_string()], ..DeviceLists::default() };

        let json = serde_json::to_value(&lists).unwrap();

        assert_eq!(json["audioOutput"], serde_json::json!(["Speakers"]));
        assert_eq!(json["midiInput"], serde_json::json!([]));
    }
}
