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

    assert.throws(() => store.signIn('aarav@gmail.com', 'wrongpass'));

    const loginA = store.signIn('aarav@gmail.com', 'healthpass123');
    assert.equal(loginA.uid, regA.uid);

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

    assert.equal(store.verifySessionToken(`${regA.token}tamper`), null);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('PasswordWorkspaceStore supports changePassword, email reset code verification, calendar links, and VC Bo chat history', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'velacare-pwd2-'));
  try {
    const store = new PasswordWorkspaceStore(tmpDir, 'test-session-secret-0123456789abcdef');
    const reg = await store.signUp('meera@example.com', 'firstPass99');

    await assert.rejects(() => store.changePassword(reg.uid, 'wrongPass', 'secondPass88'));
    await store.changePassword(reg.uid, 'firstPass99', 'secondPass88');
    assert.throws(() => store.signIn('meera@example.com', 'firstPass99'));
    assert.equal(store.signIn('meera@example.com', 'secondPass88').uid, reg.uid);

    const challenge = await store.createPasswordResetChallenge('meera@example.com');
    assert.equal(challenge.email, 'meera@example.com');
    assert.match(challenge.code, /^\d{6}$/);

    await assert.rejects(() => store.verifyAndResetPassword('meera@example.com', '000000', 'thirdPass77'));
    await store.verifyAndResetPassword('meera@example.com', challenge.code, 'thirdPass77');
    assert.equal(store.signIn('meera@example.com', 'thirdPass77').uid, reg.uid);

    const med = await store.saveMedicine(reg.uid, {
      id: 'med_1',
      ownerId: reg.uid,
      name: 'Vitamin D3',
      dosageQuantity: '1 tablet',
      timingSlot: 'Morning',
      scheduledTime: '08:30 AM',
      mealInstruction: 'After breakfast',
      notes: 'Daily',
      takenToday: false,
      lastTakenDate: '',
    });
    assert.equal(med.id, 'med_1');
    await store.updateMedicineCalendarEvent(reg.uid, 'med_1', 'gcal_evt_123');
    assert.equal(store.getWorkspace(reg.uid).medicines[0].calendarEventId, 'gcal_evt_123');

    const savedChat = await store.saveChatThread(reg.uid, {
      id: 'chat_1',
      ownerId: reg.uid,
      title: 'Sleep & Water Question',
      updatedAt: '2026-12-16T05:00:00.000Z',
      messages: [
        { id: 'm1', role: 'user', text: 'How much water should I drink?', createdAt: '2026-12-16T05:00:00.000Z', language: 'en' },
        { id: 'm2', role: 'assistant', text: 'Aim for 7-8 glasses spread across your day.', createdAt: '2026-12-16T05:00:02.000Z', language: 'en' },
      ],
    });
    assert.equal(savedChat.messages.length, 2);
    assert.equal(store.getWorkspace(reg.uid).chats.length, 1);

    await store.deleteChatThread(reg.uid, 'chat_1');
    assert.equal(store.getWorkspace(reg.uid).chats.length, 0);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
