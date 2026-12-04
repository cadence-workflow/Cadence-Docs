import assert from 'node:assert/strict';
import test from 'node:test';
import {applyCategoryLinks} from './sidebars.utils.ts';

test('attaches index doc as category link and removes it from items', () => {
  const result = applyCategoryLinks({
    docs: [
      {
        type: 'category',
        label: 'Get Started',
        items: [
          {type: 'doc', id: 'get-started/index'},
          {type: 'doc', id: 'get-started/install'},
        ],
      },
    ],
  });

  assert.deepEqual(result.docs, [
    {
      type: 'category',
      label: 'Get Started',
      link: {type: 'doc', id: 'get-started/index'},
      items: [{type: 'doc', id: 'get-started/install'}],
    },
  ]);
});

test('attaches single leaf doc as category link and removes it from items', () => {
  const result = applyCategoryLinks({
    docs: [
      {
        type: 'category',
        label: 'Single Page',
        items: [{type: 'doc', id: 'single-page/overview'}],
      },
    ],
  });

  assert.deepEqual(result.docs, [
    {
      type: 'category',
      label: 'Single Page',
      link: {type: 'doc', id: 'single-page/overview'},
      items: [],
    },
  ]);
});

test('includes category-linked doc IDs when computing parent category slug', () => {
  const result = applyCategoryLinks({
    docs: [
      {
        type: 'category',
        label: 'Parent',
        items: [
          {
            type: 'category',
            label: 'Single Index Sub',
            items: [{type: 'doc', id: 'parent/sub-a/index'}],
          },
          {
            type: 'category',
            label: 'Multi Doc Sub',
            items: [
              {type: 'doc', id: 'parent/sub-b/first'},
              {type: 'doc', id: 'parent/sub-b/second'},
            ],
          },
        ],
      },
    ],
  });

  const [parent] = result.docs;
  assert.deepEqual(parent.link, {
    type: 'generated-index',
    title: 'Parent',
    slug: '/parent',
  });
  assert.deepEqual(parent.items[0].link, {
    type: 'doc',
    id: 'parent/sub-a/index',
  });
  assert.deepEqual(parent.items[0].items, []);
  assert.deepEqual(parent.items[1].link, {
    type: 'generated-index',
    title: 'Multi Doc Sub',
    slug: '/parent/sub-b',
  });
});

test('preserves parent generated-index when all children are single-doc subcategories', () => {
  const result = applyCategoryLinks({
    docs: [
      {
        type: 'category',
        label: 'Parent',
        items: [
          {
            type: 'category',
            label: 'Sub A',
            items: [{type: 'doc', id: 'parent/sub-a/index'}],
          },
          {
            type: 'category',
            label: 'Sub B',
            items: [{type: 'doc', id: 'parent/sub-b/only'}],
          },
        ],
      },
    ],
  });

  const [parent] = result.docs;
  assert.deepEqual(parent.link, {
    type: 'generated-index',
    title: 'Parent',
    slug: '/parent',
  });
});

test('respects skipSlugs without modifying category items or link', () => {
  const result = applyCategoryLinks(
    {
      docs: [
        {
          type: 'category',
          label: 'About',
          items: [{type: 'doc', id: 'about/license'}],
        },
      ],
    },
    {skipSlugs: ['/about']},
  );

  assert.deepEqual(result.docs, [
    {
      type: 'category',
      label: 'About',
      items: [{type: 'doc', id: 'about/license'}],
    },
  ]);
});
