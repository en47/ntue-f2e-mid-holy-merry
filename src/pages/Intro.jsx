// /intro: the Intro page (its markup and modules from before React, docs/REACT-SHELL.md).
import LegacyPage from '../components/LegacyPage/LegacyPage.jsx';
import markup from './markup/intro.html?raw';

const load = () => import('../../js/intro.js');
export default function Intro() {
  return <LegacyPage name="intro" markup={markup} load={load} />;
}
