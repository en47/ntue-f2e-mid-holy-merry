// /wish: the Wish page (its markup and modules from before React, docs/REACT-SHELL.md).
import LegacyPage from '../components/LegacyPage/LegacyPage.jsx';
import markup from './markup/wish.html?raw';

const load = () => import('../../js/wish.js');
export default function Wish() {
  return <LegacyPage name="wish" markup={markup} load={load} />;
}
