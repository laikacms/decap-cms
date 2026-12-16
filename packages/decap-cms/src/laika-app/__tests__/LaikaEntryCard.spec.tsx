import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

// Mock the i18n useTranslate to return a passthrough.
vi.mock('@/core/i18n', () => ({
  useTranslate: () => (key: string) => key,
  translate: () => (Component: React.ComponentType<any>) => {
    return function Translated(props: any) {
      return <Component {...props} t={(key: string) => key} />;
    };
  },
}));

vi.mock('../../core/hooks/useGetAsset', () => ({
  useGetAsset: () => (path: string) => ({ toString: () => path }),
}));

vi.mock('../../core/reducers/collections', () => ({
  selectEntryCollectionTitle: (collection: { label: string }, entry: { slug: string }) => 'Title for ' + entry.slug,
}));

import LaikaEntryCard from '@/laika-app/LaikaEntryCard';

const baseProps = {
  collection: {
    name: 'posts',
    label: 'Posts',
    type: 'folder_based_collection',
  } as any,
  entry: {
    slug: 'hello-world',
    data: { title: 'Hello world', body: 'Body' },
  } as any,
  inferredFields: { imageField: null },
  viewStyle: 'VIEW_STYLE_LIST',
  workflowStatus: null,
};

describe('LaikaEntryCard', () => {
  it('renders the entry title and links to the editor', () => {
    const { getByText, getByRole } = render(
      <MemoryRouter>
        <LaikaEntryCard {...baseProps} />
      </MemoryRouter>,
    );
    expect(getByText('Title for hello-world')).toBeInTheDocument();
    const link = getByRole('link') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('/collections/posts/entries/hello-world');
    // Tagged for the shell's j/k + arrow-key list navigation.
    expect(link).toHaveAttribute('data-laika-nav-item');
  });

  it('shows the workflow badge with the appropriate intent', () => {
    const { getByText } = render(
      <MemoryRouter>
        <LaikaEntryCard {...baseProps} workflowStatus="draft" />
      </MemoryRouter>,
    );
    // Mocked t returns the key — the badge text is the i18n key.
    expect(getByText('editor.editorToolbar.draft')).toBeInTheDocument();
  });

  it('renders in grid view without throwing', () => {
    const { getByText } = render(
      <MemoryRouter>
        <LaikaEntryCard {...baseProps} viewStyle="VIEW_STYLE_GRID" />
      </MemoryRouter>,
    );
    expect(getByText('Title for hello-world')).toBeInTheDocument();
  });

  it('shows the collection label when supplied (multi-collection listings)', () => {
    const { getByText } = render(
      <MemoryRouter>
        <LaikaEntryCard {...baseProps} collectionLabel="Posts" />
      </MemoryRouter>,
    );
    expect(getByText('Posts')).toBeInTheDocument();
  });

  // GHSA-x5xc-5mj7-9vvw: the image comes from entry content, so it must never
  // reach the generated stylesheet, where it could add its own declarations.
  it('sets the card image as an inline style', () => {
    const { container } = render(
      <MemoryRouter>
        <LaikaEntryCard
          {...baseProps}
          entry={{ slug: 'x', data: { image: 'https://example.com/x);position:fixed;z-index:99999' } } as any}
          inferredFields={{ imageField: 'image' } as any}
          viewStyle="VIEW_STYLE_GRID"
        />
      </MemoryRouter>,
    );
    const css = Array.from(document.styleSheets)
      .flatMap(sheet => Array.from(sheet.cssRules))
      .map(rule => rule.cssText)
      .join('\n');
    expect(css).not.toContain('example.com');
    expect(container.querySelector('[style*="example.com"]')).toBeInTheDocument();
  });

  // GHSA-9fg8-wxhv-7v3f: encodeURI threw on a lone surrogate.
  it.each(['VIEW_STYLE_LIST', 'VIEW_STYLE_GRID'])('renders when the image is a lone surrogate (%s)', viewStyle => {
    const { getByText } = render(
      <MemoryRouter>
        <LaikaEntryCard
          {...baseProps}
          entry={{ slug: 'x', data: { image: 'https://example.com/\uD800' } } as any}
          inferredFields={{ imageField: 'image' } as any}
          viewStyle={viewStyle}
        />
      </MemoryRouter>,
    );
    expect(getByText('Title for x')).toBeInTheDocument();
  });
});
