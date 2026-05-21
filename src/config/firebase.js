'use strict';

const { initializeApp, getApps } = require('firebase/app');
const { getAuth } = require('firebase/auth');
const env = require('./env');

const firebaseConfig = {
  apiKey: env.FIREBASE_API_KEY,
  authDomain: env.FIREBASE_AUTH_DOMAIN,
  projectId: env.FIREBASE_PROJECT_ID,
  storageBucket: env.FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.FIREBASE_MESSAGING_SENDER_ID,
  appId: env.FIREBASE_APP_ID,
};

// Guard against re-initialisation on hot-reload in dev
const firebaseApp = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);

const auth = getAuth(firebaseApp);

module.exports = { firebaseApp, auth };
