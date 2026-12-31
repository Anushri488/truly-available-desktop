import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isHttpsUrl, isSiteUrl } from '../src/main/urls';

describe('isHttpsUrl', () => {
  it('allows https links', () => {
    assert.equal(isHttpsUrl('https://github.com/owner/repo'), true);
  });

  it('blocks every other kind of link', () => {
    for (const url of ['http://github.com', 'javascript:alert(1)', 'file:///C:/Windows/System32/calc.exe', 'ms-settings:', 'not a url', '']) {
      assert.equal(isHttpsUrl(url), false, url);
    }
  });
});

describe('isSiteUrl', () => {
  it('allows pages of the Truly Available site', () => {
    assert.equal(isSiteUrl('https://truly-available.onrender.com/'), true);
    assert.equal(isSiteUrl('https://truly-available.onrender.com/docs#help'), true);
  });

  it('blocks other sites, including look-alikes and plain http', () => {
    for (const url of [
      'https://github.com/',
      'http://truly-available.onrender.com/',
      'https://truly-available.onrender.com.evil.example/',
      'https://evil.example/?https://truly-available.onrender.com/',
    ]) {
      assert.equal(isSiteUrl(url), false, url);
    }
  });
});
