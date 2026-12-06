// /vending: the Vending page (its markup and modules from before React, docs/REACT-SHELL.md).
import LegacyPage from '../components/LegacyPage/LegacyPage.jsx';
import markup from './markup/vending.html?raw';

const load = () => import('../../js/vending.js');
export default function Vending() {
  return <LegacyPage name="vending" markup={markup} load={load} />;
}
