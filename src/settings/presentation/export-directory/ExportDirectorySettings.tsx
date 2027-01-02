import { useWorkbench } from '../../../workbench';
import { useStore } from '../../../shared/presentation/useStore';
import { EXPORT_FORMATS, type ExportFormat } from '../../domain/ExportDirectory';
import { useSettings } from '../SettingsContext';
import './ExportDirectorySettings.css';

const FORMAT_LABELS: Readonly<Record<ExportFormat, string>> = {
  clap: 'CLAP plugins',
  vst3: 'VST3 plugins',
  standalone: 'Standalone applications',
};

export function ExportDirectorySettings() {
  return (
    <section className="settings-section">
      <p className="section-title">EXPORT FOLDERS</p>
      <div className="export-folders">
        {EXPORT_FORMATS.map(format => <ExportDirectoryRow key={format} format={format} />)}
      </div>
    </section>
  );
}

function ExportDirectoryRow({ format }: { format: ExportFormat }) {
  const settings = useSettings();
  const selected = useStore(settings.selectedExportDirectories)[format];
  const { notify } = useWorkbench();
  const directory = selected ?? settings.defaultExportDirectory(format);
  const label = FORMAT_LABELS[format];
  const choose = () => settings.chooseExportDirectory(format).catch((error: unknown) => notify.error(String(error)));

  return (
    <div className="export-folder">
      <span className="export-folder-format">{label}</span>
      <span className={`export-folder-path ${selected === null ? 'default' : ''}`}>
        {directory ?? 'Asked at the first export'}
      </span>
      <button className="btn" type="button" aria-label={`Choose the folder for ${label}`} onClick={() => void choose()}>
        Choose …
      </button>
      <button
        className="btn"
        type="button"
        aria-label={`Reset the folder for ${label}`}
        disabled={selected === null}
        onClick={() => settings.selectExportDirectory(format, null)}
      >
        Reset
      </button>
    </div>
  );
}
