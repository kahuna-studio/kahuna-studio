import { KeyHint } from '../../../shared/presentation/KeyHint';
import { Tile, TileBody } from '../tile-world/Tile';
import { useWorkbench } from '../WorkbenchContext';
import { shortcutsTile } from './tileInfo';
import './ShortcutsTile.css';

interface Shortcut {
  keys: string;
  label: string;
}

/** `commands` are the shortcuts that the hosted views handle themselves. */
export function ShortcutsTile({ commands }: { commands: Shortcut[] }) {
  const { layout } = useWorkbench();

  return (
    <Tile id={shortcutsTile.id} scope="Global">
      <TileBody>
        <p className="section-title">VIEWS</p>
        <dl className="sc-list">
          {layout.map((tile) => (
            <ShortcutRow key={tile.id} keys={`mod+${tile.shortcutKey}`} label={tile.title} />
          ))}
        </dl>

        <p className="section-title">NAVIGATION</p>
        <dl className="sc-list">
          <ShortcutRow keys="mod+arrows" label="Move to the neighbouring view" />
        </dl>

        <p className="section-title">COMMANDS</p>
        <dl className="sc-list">
          {commands.map((command) => <ShortcutRow key={command.keys} {...command} />)}
        </dl>
      </TileBody>
    </Tile>
  );
}

function ShortcutRow({ keys, label }: { keys: string; label: string }) {
  return (
    <div className="sc-row">
      <dt><KeyHint keys={keys} /></dt>
      <dd>{label}</dd>
    </div>
  );
}
