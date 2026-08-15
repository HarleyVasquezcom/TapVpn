(function () {
  'use strict';

  window.TapVpnGeo = {
    order: ['us', 'ca', 'gb', 'de', 'fr', 'es', 'jp', 'au', 'br', 'nl'],
    countries: {
      us: { name: 'United States', ip: '198.51.100.10', shown: '198.51.xx.xx' },
      ca: { name: 'Canada', ip: '198.51.100.20', shown: '198.51.xx.xx' },
      gb: { name: 'United Kingdom', ip: '198.51.100.30', shown: '198.51.xx.xx' },
      de: { name: 'Germany', ip: '198.51.100.40', shown: '198.51.xx.xx' },
      fr: { name: 'France', ip: '198.51.100.50', shown: '198.51.xx.xx' },
      es: { name: 'Spain', ip: '198.51.100.60', shown: '198.51.xx.xx' },
      jp: { name: 'Japan', ip: '203.0.113.10', shown: '203.0.xx.xx' },
      au: { name: 'Australia', ip: '203.0.113.20', shown: '203.0.xx.xx' },
      br: { name: 'Brazil', ip: '203.0.113.30', shown: '203.0.xx.xx' },
      nl: { name: 'Netherlands', ip: '203.0.113.40', shown: '203.0.xx.xx' },
    },
  };
})();