// input.js — keyboard map for Sigilfall. Mouse lives on the card elements
// themselves (render.js wires clicks); this module only translates keys
// into the action names main.js understands, so bindings stay in one place.
//
//   1–7          play that card in hand
//   Enter/Space  end turn (or continue past title / end screens)
//   R            restart the gauntlet
//   M            mute / unmute
//   H            help overlay

export function bindKeys(actions) {
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key;
    if (key >= '1' && key <= '7') {
      actions.playIndex(Number(key) - 1);
    } else if (key === 'Enter' || key === ' ') {
      event.preventDefault();
      actions.confirm();
    } else if (key === 'r' || key === 'R') {
      actions.restart();
    } else if (key === 'm' || key === 'M') {
      actions.toggleMute();
    } else if (key === 'h' || key === 'H' || key === 'Escape') {
      actions.toggleHelp();
    }
  });
}
