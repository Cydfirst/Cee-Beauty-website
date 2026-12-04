import {onRequestGet as render} from '../_shared/journal-route.js';export const onRequestGet=ctx=>render({...ctx,params:{path:[ctx.params.slug]}});
