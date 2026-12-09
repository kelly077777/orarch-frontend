import { useState, useEffect } from 'react';

const FR = {
  'Overview': "Vue d'ensemble",
  'Plans': 'Plans',
  'Documents': 'Documents',
  'Observations': 'Observations',
  'Tasks': 'Tâches',
  'Calendar': 'Calendrier',
  'Compte rendu': 'Compte rendu',
  'Reports': 'Rapports',
  'Team & Permissions': 'Équipe et permissions',
  'Team': 'Équipe',
  'Settings': 'Paramètres',
  'Project Overview': 'Aperçu du projet',
  'Back to Projects': 'Retour aux projets',
  'Back': 'Retour',
  'Actions': 'Actions',
  'Edit project': 'Modifier le projet',
  'Change status': 'Changer le statut',
  'Archive project': 'Archiver le projet',
  'Delete project': 'Supprimer le projet',
  'My Profile': 'Mon profil',
  'Sign out': 'Se déconnecter',
  'Search documents...': 'Rechercher des documents...',
  'Tasks in progress': 'Tâches en cours',
  'Upcoming events': 'Événements à venir',
  'Project progress': 'Avancement du projet',
  'Next events': 'Prochains événements',
  'View calendar': 'Voir le calendrier',
  'Tasks by status': 'Tâches par statut',
  'No upcoming events': 'Aucun événement à venir',
  'Completed': 'Terminé',
  'In progress': 'En cours',
  'Pending': 'En attente',
  'Overdue': 'En retard',
  'Weather': 'Météo',
  'Humidity': 'Humidité',
  'Wind': 'Vent',
  'Feels like': 'Ressenti',
  'Pressure': 'Pression',
  'Organization': 'Organisation',
  'Organization name': "Nom de l'organisation",
  'Preferences': 'Préférences',
  'Language': 'Langue',
  'Theme': 'Thème',
  'Light': 'Clair',
  'Dark': 'Sombre',
  'System': 'Système',
  'Save Settings': 'Enregistrer les paramètres',
  'Settings saved successfully.': 'Paramètres enregistrés avec succès.'
};

export function getLang() {
  if (typeof window === 'undefined') return 'en';
  return localStorage.getItem('settings_language') === 'fr' ? 'fr' : 'en';
}

export function translate(text, lang) {
  if (lang !== 'fr') return text;
  return FR[text] || text;
}

export function useT() {
  const [lang, setLang] = useState('en');
  useEffect(function () {
    setLang(getLang());
    const h = function () { setLang(getLang()); };
    window.addEventListener('orarch-settings', h);
    window.addEventListener('storage', h);
    return function () {
      window.removeEventListener('orarch-settings', h);
      window.removeEventListener('storage', h);
    };
  }, []);
  return function (text) { return translate(text, lang); };
}

export function saveSetting(key, value) {
  localStorage.setItem('settings_' + key, value);
  window.dispatchEvent(new Event('orarch-settings'));
}

export function applyStoredTheme() {
  const theme = localStorage.getItem('settings_theme') || 'system';
  const systemDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const resolved = theme === 'system' ? (systemDark ? 'dark' : 'light') : theme;
  document.documentElement.setAttribute('data-theme', resolved);
  document.documentElement.setAttribute('lang', getLang());
}
