"""Opt-in CUDA parity check. Run with the local decision environment and PYTHONPATH=.:src."""
from io import BytesIO
from statistics import median
from time import perf_counter

from PIL import Image, ImageDraw
from scripts.smolvlm_model import classify, classify_pair


def synthetic(shape, color, symbol):
    image = Image.new('RGB', shape, color)
    draw = ImageDraw.Draw(image)
    if symbol:
        draw.ellipse((110,50,190,130), fill='white')
        draw.rectangle((90,128,210,270), fill='white')
        for x in (90,170):
            draw.rectangle((x,270,x+40,380), fill='white')
    else:
        for y in range(30,300,60):
            for x in range(40,600,80):
                draw.ellipse((x,y,x+48,y+48), fill='#004477')
    buffer = BytesIO()
    image.save(buffer, format='JPEG')
    return buffer.getvalue()


def compare():
    frames = [synthetic((640,360),'#eaa873',False), synthetic((300,400),'#355463',True)]
    for count in (1,4,5):
        scenarios = ['person','smoke','fire','pet','baby'][:count]
        expected = [classify(frame, scenarios)['results'] for frame in frames]
        assert expected[0] != expected[1], 'Image features may not be reaching the classifier'
        for reverse in (False, True):
            output = classify_pair(frames[::-1] if reverse else frames, scenarios)
            actual = output['cameras'][::-1] if reverse else output['cameras']
            for reference, result in zip(expected, actual, strict=True):
                for name in scenarios:
                    assert reference[name]['state'] == result[name]['state']
                    for label, value in reference[name]['probabilities'].items():
                        assert abs(result[name]['probabilities'][label]-value) <= .0005
        print('PASS single and paired decisions in both camera orders',count)
        if count == 4:
            for label, predict in [('single',lambda:[classify(f,scenarios) for f in frames]),
                                   ('pair',lambda:classify_pair(frames,scenarios))]:
                times = []
                for _ in range(12):
                    start = perf_counter()
                    predict()
                    times.append((perf_counter()-start)*1000)
                print(label, round(median(times),1), 'ms for two frames')


if __name__ == '__main__':
    compare()
