import {Random, fixed2} from './python.js';
export const random = new Random();

export function generate_expression_from_grammar(rules, min_iters, max_iters, oscillation, starting_expression = ['E'], rng = random) {
    min_iters = Math.min(min_iters, max_iters);
    let i = 0, current = starting_expression, max_attempts = 200;
    while (i < min_iters && max_attempts > 0) {
        current = starting_expression;
        let should_terminate = false;
        for (i = 0; i < max_iters; i++) {
            if (should_terminate) break;
            should_terminate = true;
            const next_expr = [];
            for (const element of current) {
                if (!(element in rules)) { next_expr.push(element); continue; }
                should_terminate = false;
                const random_rule = rng.choice(rules[element]);
                next_expr.push(...random_rule);
            }
            current = next_expr;
            // Python's for variable remains on its last iteration, even at exhaustion.
            if (i === max_iters - 1) break;
        }
        max_attempts--;
    }
    for (let idx = 0; idx < current.length; idx++) {
        if (current[idx] === 'E') current[idx] = 'x';
        else if (current[idx] === 'C') current[idx] = fixed2(rng.random() * oscillation);
    }
    return to_string_expression(current);
}
export function generate_expression(min_iters, max_iters, rng = random) {
    return generate_expression_from_grammar({E: [
        ['(', 'E', '+', 'E', ')'], ['(', 'E', '*', 'E', ')'], ['sin(', 'E', ')'],
        ['cos(', 'E', ')'], ['mod(', 'E', ',', 'C', ')'], ['x'], ['y'], ['C']
    ]}, min_iters, max_iters, 30, ['E'], rng);
}
export function create_grammar_from_config(config) {
    const alternatives = [];
    for (const name of config.binary || []) alternatives.push(name === 'mod' ? [name, '(', 'E', ',', 'C', ')'] : [name, '(', 'E', ',', 'E', ')']);
    for (const name of config.unary || []) alternatives.push([name, '(', 'E', ')']);
    if (config.constants) alternatives.push(['C']);
    alternatives.push(['x'], ['y']);
    if (config.allow_time) alternatives.push(['t']);
    alternatives.push(['E', '+', 'E'], ['E', '*', 'E']);
    return {E: alternatives};
}
export const to_string_expression = expr => expr.join('');
