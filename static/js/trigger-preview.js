// Only server-confirmed alarms change the score label. Never infer a hit from a score.
window.triggerPreview = {
    draw(context,x,y,color) {
        context.fillStyle=color;
        context.beginPath();
        context.arc(x,y,3,0,Math.PI*2);
        context.fill();
    },
    label() { return ' '+i18n.t('Triggered'); }
};
