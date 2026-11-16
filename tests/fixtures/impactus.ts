export function impactusPost(id = 900000001) {
  return {
    id,
    slug: `test-devotional-${id}`,
    status: 'publish',
    type: 'post',
    date: '2026-11-10T00:00:00',
    date_gmt: '2026-11-10T05:00:00',
    modified: '2026-11-10T01:00:00',
    modified_gmt: '2026-11-10T06:00:00',
    link: `https://www.impactus.org/daily-devotional/test-devotional-${id}/`,
    title: { rendered: 'Hope &amp; Courage' },
    excerpt: { rendered: '<p>Encouragement for the family &amp; home.</p>' },
    content: {
      protected: false,
      rendered:
        '<p><strong>Theme of the Week:</strong> Courage</p><p><strong>Bible Verse:</strong> Be strong (Joshua 1:9).</p><p><strong>Scripture Reading:</strong> Joshua 1:1-9</p><p>This full body must never reach previews.</p><script>danger()</script>',
    },
    author: 900001,
    featured_media: 900002,
    categories: [191, 900003],
    tags: [900004],
    _embedded: {
      'author': [
        { id: 900001, name: 'José Writer', link: 'https://www.impactus.org/author/writer/' },
      ],
      'wp:featuredmedia': [
        {
          id: 900002,
          source_url: 'https://www.impactus.org/wp-content/uploads/example.png',
          alt_text: 'A quiet &amp; peaceful morning',
        },
      ],
      'wp:term': [
        [
          {
            id: 191,
            taxonomy: 'category',
            name: 'Daily Devotional',
            slug: 'daily-devotional',
            link: 'https://www.impactus.org/category/daily-devotional/',
          },
          {
            id: 900003,
            taxonomy: 'category',
            name: 'Family',
            slug: 'family',
            link: 'https://www.impactus.org/category/family/',
          },
        ],
        [
          {
            id: 900004,
            taxonomy: 'post_tag',
            name: 'Courage',
            slug: 'courage',
            link: 'https://www.impactus.org/tag/courage/',
          },
        ],
      ],
    },
  }
}
