// ── Métadonnées visuelles des astres (ZÉRO SPOILER — apparence extérieure uniquement) ──
const BODY_DATA = {
  'Soleil': {
    type: 'Étoile',
    stat: 'Diamètre estimé : 1 600 000 km',
    desc: 'Astre central du système, baigné d\'une lumière dorée intense. Sa surface gronde de convections granulaires et d\'éruptions solaires périodiques.',
  },
  'Sablière Rouge': {
    type: 'Planète rocheuse',
    stat: 'Période orbitale : ~3 min',
    desc: 'Planète aride au sol couleur rouille, recouverte de vastes étendues de sable fin en perpétuel mouvement. Un flux de sable s\'échappe continuellement vers sa jumelle.',
  },
  'Sablière Noire': {
    type: 'Planète rocheuse',
    stat: 'Distance à sa jumelle : ~8 500 km',
    desc: 'Jumelle sombre et volcanique de la Sablière Rouge. Sa surface obscure contraste avec les flux de sable ardent qu\'elle reçoit en permanence de son homologue.',
  },
  'Âtrebois': {
    type: 'Planète forestière',
    stat: 'Vitesse orbitale : 2,8 km/s',
    desc: 'Planète verdoyante recouverte de forêts denses et de reliefs variés. D\'actifs geysers jaillissent depuis plusieurs points de sa surface rocheuse.',
  },
  'Rocaille': {
    type: 'Lune rocheuse',
    stat: 'Diamètre : ~420 km',
    desc: 'Petite lune cratérisée orbitant autour d\'Âtrebois. Sa surface gris-brun est marquée par d\'innombrables impacts et ne présente aucune atmosphère visible.',
  },
  'Cravité': {
    type: 'Planète fragmentée',
    stat: 'Intégrité de la croûte : ~37 %',
    desc: 'Planète dont la croûte rocheuse se désagrège continuellement. Des blocs entiers se détachent et tombent vers un noyau d\'un noir absolu, visible depuis l\'espace.',
  },
  'Lanterne Sombre': {
    type: 'Lune incandescente',
    stat: 'Température de surface : ~4 200 K',
    desc: 'Lune brillante et incandescente en orbite autour de Cravité. Elle projette régulièrement des boules de feu en direction de la planète mère.',
  },
  'Léviathe': {
    type: 'Géante océanique',
    stat: 'Vitesse des cyclones : ~900 km/h',
    desc: 'Immense planète entièrement recouverte d\'un vaste océan vert. Son épaisse atmosphère nuageuse est parcourue en permanence par de violents cyclones visibles depuis l\'espace.',
  },
  'Sombronces': {
    type: 'Planète végétale',
    stat: 'Densité atmosphérique : 4,8 atm',
    desc: 'Planète enveloppée dans un épais brouillard violet. Sa surface est envahie par d\'immenses lianes tentaculaires qui s\'étendent jusqu\'aux couches atmosphériques supérieures.',
  },
  "L'Intrus": {
    type: 'Comète errante',
    stat: 'Excentricité orbitale : 0,82',
    desc: 'Objet glacé en orbite fortement elliptique autour du Soleil. Sa surface libère une longue traînée lumineuse soufflée par le vent solaire à mesure qu\'il se rapproche de l\'étoile.',
  },
  'Station Solaire': {
    type: 'Station spatiale Nomai',
    stat: 'Orbite : ~1 200 km d\'altitude',
    desc: 'Station Nomai construite pour orbiter à la lisière de la photosphère solaire. Son but était de provoquer une supernova artificielle afin d\'alimenter le Projet Sablière Noire.',
  },
  'Lance-Sondes Orbital': {
    type: 'Station spatiale Nomai',
    stat: 'Puissance de lancement : 100 %',
    desc: 'Immense canon orbital construit par les Nomai au-dessus de Léviathe. Il a été conçu pour lancer une sonde dans une direction aléatoire au début de chaque boucle temporelle à la recherche de l\'Œil de l\'Univers.',
  },
  'Trou Blanc': {
    type: 'Anomalie spatio-temporelle',
    stat: 'Rayon de distorsion : Constant',
    desc: 'Anomalie gravitationnelle repoussant toute matière. C\'est le point de sortie de la distorsion gravitationnelle provoquée par le Trou Noir situé au cœur de Cravité.',
  },
  'Station du Trou Blanc': {
    type: 'Station spatiale Nomai',
    stat: 'Orientation : Cravité',
    desc: 'Station de recherche Nomai construite près du Trou Blanc. Elle sert de récepteur de distorsion permettant de retourner sur Cravité après y être tombé.',
  },
};

export class UI {
  constructor() {
    // ── Info panel ──────────────────────────────────────────────────────────
    this._panel = document.getElementById('info-panel');
    this._nameEl = document.getElementById('planet-name');
    this._typeEl = document.getElementById('planet-type');
    this._statEl = document.getElementById('planet-stat');
    this._descEl = document.getElementById('planet-desc');
    this._btnClose = document.getElementById('btn-close');
    this._btnExplorePlanet = document.getElementById('btn-explore-planet');
    this._currentExploreUrl = null;

    // ── Sidebar ─────────────────────────────────────────────────────────────
    this._btnGlobal = document.getElementById('btn-global');
    this._btnToggle = document.getElementById('btn-sidebar-toggle');
    this._bodyItems = document.querySelectorAll('.body-item[data-body]');

    // ── Onboarding ───────────────────────────────────────────────────────────
    this._onboarding = document.getElementById('onboarding');

    // ── Events from camera ───────────────────────────────────────────────────
    document.addEventListener('planet-focus', e => {
      const { bodyName } = e.detail;
      this._populatePanel(bodyName);
      this._panel.classList.remove('hidden');
      this._dismissOnboarding();
      this._setActive(bodyName);

      if (bodyName === 'Âtrebois') {
        this._btnExplorePlanet.textContent = "Explorer le village";
        this._btnExplorePlanet.classList.remove('hidden');
        this._currentExploreUrl = 'village.html';
      } else if (bodyName === 'Léviathe') {
        this._btnExplorePlanet.textContent = "Explorer l'océan";
        this._btnExplorePlanet.classList.remove('hidden');
        this._currentExploreUrl = 'giants_deep.html';
      } else if (bodyName === 'Sombronces') {
        this._btnExplorePlanet.textContent = "Explorer le brouillard";
        this._btnExplorePlanet.classList.remove('hidden');
        this._currentExploreUrl = 'dark_bramble.html';
      } else if (bodyName === 'Cravité') {
        this._btnExplorePlanet.textContent = "Explorer l'intérieur";
        this._btnExplorePlanet.classList.remove('hidden');
        this._currentExploreUrl = 'brittle_hollow.html';
      } else if (bodyName === 'Sablière Rouge' || bodyName === 'Sablière Noire') {
        this._btnExplorePlanet.textContent = "Explorer les canyons";
        this._btnExplorePlanet.classList.remove('hidden');
        this._currentExploreUrl = 'ember_twin.html';
      } else {
        this._btnExplorePlanet.classList.add('hidden');
        this._currentExploreUrl = null;
      }
    });

    document.addEventListener('planet-unfocus', () => {
      this._panel.classList.add('hidden');
      this._btnExplorePlanet.classList.add('hidden');
      this._currentExploreUrl = null;
      this._setActive(null);
    });

    // "Fermer" — masque le panneau sans bouger la caméra
    this._btnClose.addEventListener('click', () => {
      this._panel.classList.add('hidden');
    });

    if (this._btnExplorePlanet) {
      this._btnExplorePlanet.addEventListener('click', () => {
        if (this._currentExploreUrl) {
          window.location.href = this._currentExploreUrl;
        }
      });
    }

    // "Vue globale" — relâche le ciblage caméra
    this._btnGlobal.addEventListener('click', () => {
      if (this._btnGlobal.classList.contains('disabled')) return;
      document.dispatchEvent(new CustomEvent('unfocus'));
    });

    // Clics sur les items du menu latéral
    this._bodyItems.forEach(item => {
      item.addEventListener('click', () => {
        document.dispatchEvent(new CustomEvent('focus-body', { detail: { name: item.dataset.body } }));
      });
    });

    // ── Sidebar Toggle ──────────────────────────────────────────────────────
    if (this._btnToggle) {
      this._btnToggle.addEventListener('click', () => {
        const isCollapsed = document.body.classList.toggle('sidebar-collapsed');
        this._btnToggle.textContent = isCollapsed ? '▶' : '◀';
        this._btnToggle.setAttribute('title', isCollapsed ? 'Développer le menu' : 'Réduire le menu');
      });
    }

    // Clics sur les labels CSS2D flottants
    document.addEventListener('click', e => {
      const label = e.target.closest('.planet-label');
      if (!label) return;
      const name = label.dataset.bodyName || label.textContent;
      document.dispatchEvent(new CustomEvent('focus-body', { detail: { name } }));
    });
  }

  _populatePanel(bodyName) {
    const data = BODY_DATA[bodyName] || {};
    this._nameEl.textContent = bodyName || '';
    this._typeEl.textContent = data.type || '';
    this._statEl.textContent = data.stat || '';
    this._descEl.textContent = data.desc || '';

    // Masque les sections vides
    this._typeEl.style.display = data.type ? '' : 'none';
    this._statEl.style.display = data.stat ? '' : 'none';
    this._descEl.style.display = data.desc ? '' : 'none';
  }

  _dismissOnboarding() {
    if (!this._onboarding) return;
    this._onboarding.classList.add('fade-out');
    this._onboarding.addEventListener('transitionend', () => this._onboarding?.remove(), { once: true });
    this._onboarding = null;
  }

  _setActive(bodyName) {
    this._bodyItems.forEach(item => {
      item.classList.toggle('active', item.dataset.body === bodyName);
    });
    this._btnGlobal.classList.toggle('disabled', bodyName === null);
  }
}
