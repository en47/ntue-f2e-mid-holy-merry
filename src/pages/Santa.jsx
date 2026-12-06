// /santa: the Santa page (its markup and modules from before React, docs/REACT-SHELL.md).
import LegacyPage from '../components/LegacyPage/LegacyPage.jsx';
import markup from './markup/santa.html?raw';

const load = () => import('../../js/santa.js');
export default function Santa() {
  return <LegacyPage name="santa" markup={markup} load={load} />;
}
