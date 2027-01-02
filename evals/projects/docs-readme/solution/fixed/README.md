# slugkit

Small, dependency-free slug helper for URLs. Converts arbitrary text into lowercase ASCII slugs.

## Installation

```bash
npm install slugkit
```

## Usage

```js
import { slugify } from "slugkit";

slugify("Hello, World!");
// => "hello-world"
```

Works in Node.js 20+ and modern browsers.

## API

### `slugify(input)`

Converts the given string into a URL-safe slug: lowercases, removes diacritics, replaces non-alphanumeric runs with a single dash and trims leading/trailing dashes.

Returns an empty string for input without letters or digits.

## License

MIT
