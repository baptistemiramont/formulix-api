const js = require("@eslint/js");
const globals = require("globals");
const stylistic = require("@stylistic/eslint-plugin");

module.exports = [
	js.configs.recommended,
	{
		languageOptions: {
			sourceType: "commonjs",
			// The API only runs on Node.js: a browser global would hide an undeclared variable
			globals: globals.node,
		},
		plugins: {
			"@stylistic": stylistic,
		},
		rules: {
			"@stylistic/indent": ["error", "tab"],
			"@stylistic/linebreak-style": ["error", "unix"],
			"@stylistic/quotes": ["error", "double"],
			"@stylistic/semi": ["error", "always"],
		},
	},
];
