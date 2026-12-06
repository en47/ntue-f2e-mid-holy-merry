// /game: the Game page (its markup and modules from before React, docs/REACT-SHELL.md).
import LegacyPage from '../components/LegacyPage/LegacyPage.jsx';
import markup from './markup/game.html?raw';

const load = () => Promise.all([import('../../js/game.js'), import('../../js/game-hero.js')]);
export default function Game() {
  return <LegacyPage name="game" markup={markup} load={load} />;
}
