/** The outdoor reflection map shared by the arcade scenes, so lacquered paint, glass and chrome reflect the sky. */
import type * as T from 'three';
import {outdoorEnvironment} from '../outdoor-environment';
export function reflections(renderer:T.WebGLRenderer){return outdoorEnvironment(renderer);}
