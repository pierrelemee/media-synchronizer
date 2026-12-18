import { container } from './services';
import {MediaSynchronizerCommand} from "./services/MediaSynchronizerCommand";



await container.get(MediaSynchronizerCommand).run();
