// The footer: the three notes (accessibility, FAQ, contact) open in the paper dialog (Redux: ui.info). On a phone the
// footer is not shown; the notes are at the foot of the menu instead.
import { useDispatch } from 'react-redux';
import { showInfo } from '../../store/uiSlice.js';
import styles from './SiteFooter.module.css';

export default function SiteFooter() {
  const dispatch = useDispatch(), note = topic => () => dispatch(showInfo(topic));
  return (
    <footer className={`site-footer ${styles.footer}`}><div className="shell footer-inner">
      <div className="footer-links"><button className="text-button" type="button" onClick={note('accessibility')}>Site Accessibility</button><span>/</span><button className="text-button" type="button" onClick={note('faq')}>FAQ</button></div>
      <p>© 2026 Holy Merry! <span aria-hidden="true">✧</span></p>
      <div className="footer-links"><a className="text-button" href="/mailbox">My Mailbox</a><span>/</span><button className="text-button" type="button" onClick={note('contact')}>Contact us</button></div>
    </div></footer>
  );
}
