import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  looksLikeHinglish,
  normalizeSpeechText,
  splitSpeechSegments,
} from './speech.ts';

describe('speech utilities', () => {
  it('routes pure English text to en-IN so words are not spelled letter by letter', () => {
    const segments = splitSpeechSegments('Take Amoxicillin 500 mg after breakfast.', 'en');
    assert.ok(segments.length > 0);
    for (const seg of segments) {
      assert.equal(seg.lang, 'en-IN');
    }
    assert.ok(segments.some((s) => s.text.includes('500 milligrams')));
  });

  it('splits mixed Hindi + English medicine names cleanly into hi-IN and en-IN runs', () => {
    const segments = splitSpeechSegments('सुबह और रात में Paracetamol 500 mg लें।', 'hi');
    const hiSegs = segments.filter((s) => s.lang === 'hi-IN');
    const enSegs = segments.filter((s) => s.lang === 'en-IN');
    assert.ok(hiSegs.some((s) => s.text.includes('सुबह')));
    assert.ok(enSegs.some((s) => s.text.includes('Paracetamol 500 milligrams')));
  });

  it('detects common Hinglish phrases accurately', () => {
    assert.equal(looksLikeHinglish('bhai kesa h'), true);
    assert.equal(looksLikeHinglish('dawai kab leni hai'), true);
    assert.equal(looksLikeHinglish('When should I take my tablet?'), false);
    assert.equal(looksLikeHinglish('मेरी दवाई कब लेनी है'), false);
  });

  it('converts common Hinglish words to Devanagari segments for natural pronunciation', () => {
    const segments = splitSpeechSegments('bhai kesa h, sab theek hai?', 'hi');
    assert.ok(segments.some((s) => s.lang === 'hi-IN' && s.text.includes('भाई')));
  });

  it('normalizes markdown symbols and slashes cleanly', () => {
    const clean = normalizeSpeechText('**Morning / Night** · BP check 10 ml');
    assert.equal(clean, 'Morning or Night , blood pressure check 10 milliliters');
  });
});
