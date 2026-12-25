import './ui/styles.css';
import { CharacterDivisionApp } from './ui/CharacterApp';

const app = document.getElementById('app');
if (app) {
  new CharacterDivisionApp(app);
}
