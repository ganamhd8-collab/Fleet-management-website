
'use strict';

const crypto = require('crypto');

const API_URL =
  process.env.TRACKSOLID_API_URL ||
  'https://eu-open.tracksolidpro.com/route/rest';

let cachedToken = null;
let tokenExpiresAt = 0;
let tokenRequestInProgress = null;

function md5(value) {
  return crypto.createHash('md5').update(value, 'utf8').digest('hex').toUpperCase();
}

function createSignature(params) {
  const secret = process.env.TRACKSOLID_APP_SECRET;
  if (!secret) throw new Error('TRACKSOLID_APP_SECRET is missing');

  const keys = Object.keys(params).filter(key => key !== 'sign').sort();
  const source = secret + keys.map(key => key + String(params[key])).join('') + secret;

  return md5(source);
}

async function post(method, privateParams = {}) {
  const appKey = process.env.TRACKSOLID_APP_KEY;
  if (!appKey) throw new Error('TRACKSOLID_APP_KEY is missing');

  const params = {
    ...privateParams,
    method,
    timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
    app_key: appKey,
    sign_method: 'md5',
    v: '1.0',
    format: 'json',
  };

  params.sign = createSignature(params);

  const response = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params),
  });

  if (!response.ok) {
    throw new Error(`TrackSolid HTTP error: ${response.status}`);
  }

  const result = await response.json();

  if (result.code && String(result.code) !== '0') {
    throw new Error(`TrackSolid API error ${result.code}: ${result.message || 'Unknown error'}`);
  }

  return result;
}

async function getToken() {
  if (cachedToken && Date.now() < tokenExpiresAt) {
    return cachedToken;
  }

  if (tokenRequestInProgress) {
    return tokenRequestInProgress;
  }

  const userId = process.env.TRACKSOLID_USER_ID;
  const passwordMd5 = process.env.TRACKSOLID_USER_PWD_MD5;

  if (!userId || !passwordMd5) {
    throw new Error('TrackSolid account credentials are missing in server/.env');
  }

  tokenRequestInProgress = post('jimi.oauth.token.get', {
    user_id: userId,
    user_pwd_md5: passwordMd5,
    expires_in: 7200,
  })
    .then(result => {
      cachedToken = result;
      tokenExpiresAt = Date.now() + 110 * 60 * 1000;
      return cachedToken;
    })
    .finally(() => {
      tokenRequestInProgress = null;
    });

  return tokenRequestInProgress;
}

function _resetTokenCacheForTests() {
  cachedToken = null;
  tokenExpiresAt = 0;
  tokenRequestInProgress = null;
}


async function listSubAccounts() {
  const tokenResponse = await getToken();
  const accessToken = tokenResponse.result?.accessToken;

  if (!accessToken) {
    throw new Error('TrackSolid access token is missing');
  }

  return post('jimi.user.child.list', {
    access_token: accessToken,
    target: process.env.TRACKSOLID_USER_ID,
  });
}
async function listDevices(targetAccount) {
  if (!targetAccount) {
    throw new Error('Target account is required');
  }

  const tokenResponse = await getToken();
  const accessToken = tokenResponse.result?.accessToken;

  if (!accessToken) {
    throw new Error('TrackSolid access token is missing');
  }

  return post('jimi.user.device.list', {
    access_token: accessToken,
    target: targetAccount,
  });
}
async function listDeviceLocations(targetAccount) {
  if (!targetAccount) {
    throw new Error('Target account is required');
  }

  const tokenResponse = await getToken();
  const accessToken = tokenResponse.result?.accessToken;

  if (!accessToken) {
    throw new Error('TrackSolid access token is missing');
  }

  return post('jimi.user.device.location.list', {
    access_token: accessToken,
    target: targetAccount,
  });
}

async function getDeviceLocation(imei) {
  if (!imei || !/^\d{10,20}$/.test(String(imei))) {
    throw new Error('A valid device IMEI is required');
  }

  const tokenResponse = await getToken();
  const accessToken = tokenResponse.result?.accessToken;

  if (!accessToken) {
    throw new Error('TrackSolid access token is missing');
  }

  return post('jimi.device.location.get', {
    access_token: accessToken,
    imeis: String(imei),
  });
}

async function getDeviceTrack(imei, beginTime, endTime) {
  if (!imei || !/^\d{10,20}$/.test(String(imei))) {
    throw new Error('A valid device IMEI is required');
  }
  if (!beginTime || !endTime) {
    throw new Error('beginTime and endTime are required');
  }

  const tokenResponse = await getToken();
  const accessToken = tokenResponse.result?.accessToken;

  if (!accessToken) {
    throw new Error('TrackSolid access token is missing');
  }

  return post('jimi.device.track.list', {
    access_token: accessToken,
    imei: String(imei),
    begin_time: String(beginTime),
    end_time: String(endTime),
    map_type: 'GOOGLE',
  });
}

module.exports = {
  post,
  getToken,
  listSubAccounts,
  listDevices,
  listDeviceLocations,
  getDeviceLocation,
  getDeviceTrack,
  _resetTokenCacheForTests,
};

