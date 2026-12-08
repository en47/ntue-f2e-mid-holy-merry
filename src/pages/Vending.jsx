// /vending: the Vending page (its markup and modules from before React, docs/REACT-SHELL.md); its workshop's studio is
// a React component (src/components/Studio, docs/STUDIO-REACT.md) the page hands to the market to put in place.
import LegacyPage from '../components/LegacyPage/LegacyPage.jsx';
import markup from './markup/vending.html?raw';

const load = () => Promise.all([import('../../js/vending.js'), import('../components/Studio/mountStudio.jsx')])
  .then(([market, { mountStudio }]) => ({ mount: () => market.mount({ studio: mountStudio }) }));
export default function Vending() {
  return <LegacyPage name="vending" markup={markup} load={load} />;
}
