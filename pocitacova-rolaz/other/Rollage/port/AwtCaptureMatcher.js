function* matchAlternatives(alternatives, name, state) {
  for (const sequence of alternatives) yield* matchSequence(sequence, 0, name, state);
}

function* matchSequence(sequence, index, name, state) {
  if (index === sequence.length) { yield state; return; }
  for (const next of matchAtom(sequence[index], name, state)) {
    yield* matchSequence(sequence, index + 1, name, next);
  }
}

function* matchRepeated(repeat, name, start) {
  if (repeat.possessive) {
    let state = start, count = 0;
    while (count < repeat.max) {
      const { value: next, done } = matchAtom(repeat.atom, name, state).next();
      if (done) break;
      const progressed = next.offset !== state.offset;
      state = next;
      count++;
      if (!progressed && count >= repeat.min) break;
    }
    if (count >= repeat.min) yield state;
    return;
  }

  // Keep the possible iterations in order so backtracking restores each
  // capture snapshot, including captures carried from an earlier iteration.
  const frame = (state, count, progressed) => ({
    state, count, progressed,
    matches: count < repeat.max && (progressed || !repeat.groupLoop && count < repeat.min)
      ? matchAtom(repeat.atom, name, state) : null,
  });
  const stack = [frame(start, 0, true)];
  while (stack.length) {
    const current = stack.at(-1);
    const next = current.matches?.next();
    if (next && !next.done) {
      stack.push(frame(next.value, current.count + 1, next.value.offset !== current.state.offset));
      continue;
    }
    stack.pop();
    // Java's backtracking group loop tries the suffix on a zero-width
    // iteration even when it has not reached the requested minimum.
    if (current.count >= repeat.min || repeat.groupLoop && !current.progressed) yield current.state;
  }
}

function* matchAtom(atom, name, state) {
  switch (atom.kind) {
    case 'expression': {
      atom.expression.lastIndex = state.offset;
      if (atom.expression.test(name)) yield { ...state, offset: atom.expression.lastIndex };
      break;
    }
    case 'group':
      for (const result of matchAlternatives(atom.alternatives, name, state)) {
        const captures = result.captures.slice();
        captures[atom.number] = name.slice(state.offset, result.offset);
        yield { offset: result.offset, captures };
      }
      break;
    case 'reference': {
      const captured = state.captures[atom.number];
      if (captured !== undefined && name.startsWith(captured, state.offset)) {
        yield { ...state, offset: state.offset + captured.length };
      }
      break;
    }
    case 'repeat':
      yield* matchRepeated(atom, name, state);
      break;
  }
}

export function captureMatcher(alternatives) {
  return name => {
    for (const state of matchAlternatives(alternatives, name, { offset: 0, captures: [] })) {
      if (state.offset === name.length) return true;
    }
    return false;
  };
}
