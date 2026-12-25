// Keep the rest of the show out of the opening scene's critical path.
import horizon from './glsl/horizon.frag?optics'
import borealis from './glsl/borealis.frag?optics'
import flux from './glsl/flux.frag?optics'
import prism from './glsl/prism.frag?optics'
import festival from './glsl/festival.frag?optics'
import storm from './glsl/storm.frag?optics'
import city from './glsl/city.frag?optics'
import jelly from './glsl/jelly.frag?optics'
import hall from './glsl/hall.frag?optics'
import meadow from './glsl/meadow.frag?optics'
import solar from './glsl/solar.frag?optics'
export { default as transport } from './glsl/ink.frag?optics'
export { default as pigment } from './glsl/pigment.frag?optics'

export const worlds = [
  horizon,
  borealis,
  flux,
  prism,
  festival,
  null,
  solar,
  storm,
  city,
  jelly,
  hall,
  meadow,
] as const
