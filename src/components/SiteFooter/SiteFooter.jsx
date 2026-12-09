// The footer: one small line at the very bottom of every page on a desktop or tablet (a phone has its notes in the
// account card instead) — the three notes (accessibility, FAQ, contact, in the
// paper dialog; Redux ui.info) and the year.
import { useDispatch } from 'react-redux';
import { showInfo } from '../../store/uiSlice.js';
import styles from './SiteFooter.module.css';

export default function SiteFooter() {
  const dispatch = useDispatch(), note = topic => () => dispatch(showInfo(topic));
  return (
    <footer className={`site-footer ${styles.footer}`} lang="en">
      <button type="button" onClick={note('accessibility')}>Site Accessibility</button><span aria-hidden="true">·</span>
      <button type="button" onClick={note('faq')}>FAQ</button><span aria-hidden="true">·</span>
      <button type="button" onClick={note('contact')}>Contact us</button><span aria-hidden="true">·</span>
      <span>© 2026 Holy Merry!</span>
    </footer>
  );
}
