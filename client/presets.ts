export const presets = [
  {
    title: "Raise test coverage",
    prompt:
      "Find the least tested code that matters most and add tests for it. Run the test suite and keep it green.",
  },
  {
    title: "Fix lint and type errors",
    prompt:
      "Run the project's linter and type checker. Fix what they report without changing behaviour, then run the tests.",
  },
  {
    title: "Update dependencies",
    prompt:
      "Update outdated dependencies one group at a time. After each group run the build and the tests, and revert a group that breaks them.",
  },
  {
    title: "Hunt one bug",
    prompt:
      "Read the code for a real bug: a wrong edge case, a race, an unhandled error. Prove it with a failing test, then fix it.",
  },
] as const;
