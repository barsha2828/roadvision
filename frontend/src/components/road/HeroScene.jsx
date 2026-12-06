import { useState } from 'react';
import RoadObject from './RoadObject';

/**
 * Small road vignette for the Home hero: lane markings, a barrier, a cone-row taper pointing toward Start journey and one
 * cone you can tap (or press) that wobbles and settles. Decorative apart from that cone, which is a labelled button.
 */
export default function HeroScene() {
  const [wobble, setWobble] = useState(0);
  return (
    <div className="hero-scene">
      <span className="hero-lane" aria-hidden="true">
        <RoadObject name="lane-edge" size={10} />
        <RoadObject name="lane-dashed" size={10} />
      </span>
      <RoadObject name="barrier-striped" size="md" className="hero-barrier" />
      <RoadObject name="cone-row" size="md" className="hero-taper" />
      <button type="button" className={`hero-cone ${wobble ? 'is-wobbling' : ''}`} key={wobble} onClick={() => setWobble((n) => n + 1)} aria-label="Nudge the traffic cone">
        <RoadObject name="cone-beacon" size="lg" />
      </button>
    </div>
  );
}
