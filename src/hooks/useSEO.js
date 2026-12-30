import { useEffect } from 'react';

function setMetaTag(attrName, attrValue, content) {
  if (content === undefined || content === null || content === '') return;
  let el = document.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonicalLink(href) {
  if (!href) return;
  let el = document.querySelector('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

/**
 * Dynamically synchronizes document title, meta tags, canonical link,
 * robots directives, and route-scoped JSON-LD structured data.
 */
export function useSEO({
  title,
  description,
  canonicalUrl,
  ogImage,
  ogType = 'website',
  robots,
  jsonLd,
}) {
  const serializedJsonLd = jsonLd ? JSON.stringify(jsonLd) : '';

  useEffect(() => {
    const baseTitle = 'SpaceView';
    const fullTitle = title
      ? `${title} | ${baseTitle}`
      : 'SpaceView - Interactive Orbital Observatory & NASA Data';
    document.title = fullTitle;

    if (description) {
      setMetaTag('name', 'description', description);
      setMetaTag('property', 'og:description', description);
      setMetaTag('name', 'twitter:description', description);
    }

    setMetaTag('property', 'og:title', fullTitle);
    setMetaTag('name', 'twitter:title', fullTitle);
    setMetaTag('property', 'og:type', ogType);

    if (canonicalUrl) {
      setCanonicalLink(canonicalUrl);
      setMetaTag('property', 'og:url', canonicalUrl);
    }

    if (ogImage) {
      setMetaTag('property', 'og:image', ogImage);
      setMetaTag('name', 'twitter:image', ogImage);
    }

    if (robots) {
      setMetaTag('name', 'robots', robots);
    } else {
      const existingRobots = document.querySelector('meta[name="robots"]');
      if (existingRobots) {
        existingRobots.remove();
      }
    }

    // Replace dynamic route-scoped JSON-LD cleanly without touching static index.html blocks
    document.querySelectorAll('script[data-seo-dynamic="true"]').forEach((node) => {
      node.remove();
    });

    if (serializedJsonLd) {
      const parsed = JSON.parse(serializedJsonLd);
      const entries = Array.isArray(parsed) ? parsed : [parsed];
      entries.forEach((entry) => {
        const script = document.createElement('script');
        script.type = 'application/ld+json';
        script.setAttribute('data-seo-dynamic', 'true');
        script.textContent = JSON.stringify(entry);
        document.head.appendChild(script);
      });
    }

    return () => {
      document.querySelectorAll('script[data-seo-dynamic="true"]').forEach((node) => {
        node.remove();
      });
    };
  }, [title, description, canonicalUrl, ogImage, ogType, robots, serializedJsonLd]);
}

export default useSEO;
