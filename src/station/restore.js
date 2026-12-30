export function restoreRide(value, scenes, ends) {
  const path = [];
  for (const key of Array.isArray(value?.path) ? value.path : []) {
    const actions = scenes[path.at(-1)]?.[3];
    if (
      path.length === 0
        ? key !== "gate"
        : !Array.isArray(actions) || !actions.some((a) => a[1] === key)
    )
      break;
    path.push(key);
  }
  return {
    path,
    found: ends.filter(
      (k) => Array.isArray(value?.found) && value.found.includes(k),
    ),
  };
}
