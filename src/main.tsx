import { render } from 'preact';
import './styles/jetons.css';
import './styles/polices.css';
import './styles/base.css';
import { Accueil } from './accueil.tsx';

const racine = document.getElementById('appli');
if (!racine) throw new Error('Point d’ancrage #appli introuvable dans index.html');
render(<Accueil />, racine);
