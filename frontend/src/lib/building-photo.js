const photos = {
  'gedung-gsg': {
    src: '/images/gedung-gsg.png',
    alt: 'Tampak depan Gedung Serba Guna Polinela',
    objectPosition: 'center 65%'
  },
  'gedung-sakura': {
    src: '/images/gedung-sakura.jpg',
    alt: 'Gedung Sakura Polinela',
    objectPosition: 'center 65%'
  },
  'gedung-cb': {
    src: '/images/gedung-cb.jpg',
    alt: 'Gedung CB Polinela',
    objectPosition: 'center 65%'
  },
  'gedung-qb': {
    src: '/images/gedung-qb.jpg',
    alt: 'Gedung QB Polinela',
    objectPosition: 'center 65%'
  }
};

export function getBuildingPhoto(slug) {
  return photos[slug] ?? null;
}
