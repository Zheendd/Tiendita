import { useId, useRef } from 'react';

export default function ProductCarousel({ title, products, renderProduct }) {
  const carouselId = useId();
  const trackRef = useRef(null);

  function scroll(direction) {
    const track = trackRef.current;
    if (!track) return;

    track.scrollBy({
      left: direction * track.clientWidth * 0.8,
      behavior: 'smooth',
    });
  }

  return (
    <section className="product-section" aria-label={title}>
      <div className="product-section__heading">
        <h3>{title}</h3>
        <span>{products.length} productos</span>
        <div className="product-carousel__controls">
          <button
            type="button"
            aria-label={`Deslizar ${title} hacia la izquierda`}
            aria-controls={carouselId}
            onClick={() => scroll(-1)}
          >
            <span aria-hidden="true">←</span>
          </button>
          <button
            type="button"
            aria-label={`Deslizar ${title} hacia la derecha`}
            aria-controls={carouselId}
            onClick={() => scroll(1)}
          >
            <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>
      <div
        className="product-carousel"
        id={carouselId}
        ref={trackRef}
        tabIndex={0}
        aria-label={`${title}: ${products.length} productos`}
      >
        {products.map(renderProduct)}
      </div>
    </section>
  );
}
