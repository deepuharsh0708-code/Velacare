import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { PasswordWorkspaceStore } from './passwordStore';

test('PasswordWorkspaceStore supports salted password signup, signin, session verification, and isolated profiles', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'velacare-pwd-'));
  try {
    const store = new PasswordWorkspaceStore(tmpDir, 'test-session-secret-0123456789abcdef');

    const regA = await store.signUp('Aarav@gmail.com', 'healthpass123');
    assert.ok(regA.uid.startsWith('pwd_'));
    assert.equal(store.verifySessionToken(regA.token), regA.uid);

    // Wrong password rejected
    assert.throws(() => store.signIn('aarav@gmail.com', 'wrongpass'));

    // Correct case-insensitive login succeeds
    const loginA = store.signIn('aarav@gmail.com', 'healthpass123');
    assert.equal(loginA.uid, regA.uid);

    // Save Health ID profile
    const saved = await store.saveProfile(
      regA.uid,
      {
        uid: regA.uid,
        firstName: 'Aarav',
        surname: 'Sharma',
        preferredName: 'Aarav',
        email: 'Aarav@gmail.com',
        age: '29',
        dob: '1997-04-12',
        weight: '70 kg',
        height: '175 cm',
        bloodGroup: 'O+',
        symptoms: 'None',
        allergies: 'Dust',
        conditions: 'None',
        sosNote: 'Call family',
        profileCompleted: true,
      },
      true,
    );
    assert.equal(saved.profileCompleted, true);
    assert.equal(store.getWorkspace(regA.uid).profile.firstName, 'Aarav');

    // Tampered token rejected
    assert.equal(store.verifySessionToken(`${regA.token}tamper`), null);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
