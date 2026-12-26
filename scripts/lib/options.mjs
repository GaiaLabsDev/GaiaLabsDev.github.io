// Options of the build, set as environment variables

/** The two old style guides, /style-guide/ and /style-guide-2/. On in local builds, off on GitHub (which sets CI). OLD_GUIDES=1 or 0 decides it by hand */
export const OLD_GUIDES = process.env.OLD_GUIDES ? process.env.OLD_GUIDES !== '0' : !process.env.CI;
