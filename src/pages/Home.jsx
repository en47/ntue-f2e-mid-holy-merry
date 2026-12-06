// /: the Home page (its markup and modules from before React, docs/REACT-SHELL.md).
import LegacyPage from '../components/LegacyPage/LegacyPage.jsx';
import markup from './markup/home.html?raw';

const load = () => Promise.all([import('../../js/home-scene.js'), import('../../js/home.js'), import('../../js/santa-model.js')]);
export default function Home() {
  return <LegacyPage name="home" markup={markup} load={load} />;
}
