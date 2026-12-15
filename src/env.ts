import {defineEnvVars} from '@sveltejs/kit/env';
export const variables=defineEnvVars({RUST_API_URL:{schema:(value)=>value}});
