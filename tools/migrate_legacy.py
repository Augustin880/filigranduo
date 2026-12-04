#!/usr/bin/env python3
"""Local-only migration. Run against a backup of the old site's public directory."""
import argparse
import datetime as dt
import json
from pathlib import Path
import re
import shutil
from urllib.parse import unquote

EXT = {'.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif'}
NEW = Path(__file__).resolve().parents[1]

def read(path):
    with path.open(encoding='utf-8-sig') as file:
        data = json.load(file)
    if not isinstance(data, dict):
        raise ValueError(f'Expected an object: {path}')
    return data

def write(path, data):
    temp = path.with_suffix('.tmp')
    temp.write_text(json.dumps(data, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    temp.replace(path)

def first(obj, *keys):
    return next((obj[k].strip() for k in keys if isinstance(obj.get(k), str) and obj[k].strip()), '')

def normalize_date(value):
    try:
        return dt.date.fromisoformat(value).isoformat()
    except ValueError:
        pass
    match = re.search(r'(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})', value)
    if match:
        months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split()
        try:
            return dt.date(int(match[3]), months.index(match[2][:3].lower())+1, int(match[1])).isoformat()
        except ValueError:
            pass
    return ''

def copy_image(value, old, warnings):
    if not value:
        return ''
    rel = Path(unquote(value.lstrip('/')))
    if rel.is_absolute() or '..' in rel.parts or rel.suffix.lower() not in EXT:
        warnings.append(f'Unsupported image path: {value}')
        return ''
    if rel.parts[:2] == ('admin','img'):
        dest = Path('img/performances').joinpath(*rel.parts[2:])
    elif rel.parts[:1] == ('img',):
        dest = rel
    else:
        warnings.append(f'Unsupported image path: {value}')
        return ''
    source = (old / rel).resolve()
    target = (NEW / dest).resolve()
    if not source.is_relative_to(old) or not target.is_relative_to(NEW / 'img'):
        warnings.append(f'Unsafe image path: {value}')
        return ''
    if not source.is_file():
        if target.is_file():
            return '/' + dest.as_posix()
        warnings.append(f'Missing image: {value}')
        return ''
    # Never overwrite a different existing file. Reuse an identical file if possible.
    if target.exists() and target.read_bytes() != source.read_bytes():
        counter = 1
        while True:
            candidate = target.with_name(f'{target.stem}-legacy-{counter}{target.suffix}')
            if not candidate.exists() or candidate.read_bytes() == source.read_bytes():
                target = candidate
                break
            counter += 1
    target.parent.mkdir(parents=True, exist_ok=True)
    if not target.exists():
        shutil.copy2(source, target)
    return '/' + target.relative_to(NEW).as_posix()

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('backup', type=Path, help='Folder containing the old data/, admin/img/ and img/ folders')
    parser.add_argument('--replace', action='store_true', help='Allow replacing existing concert and gallery lists')
    args = parser.parse_args()
    old = args.backup.resolve()
    if old == NEW:
        parser.error('Use a separate backup folder, not this new site.')
    paths = [NEW/'data/performances.json', NEW/'data/gallery.json']
    perf, gal = map(read, paths)
    if not args.replace and (perf.get('performances') or gal.get('photos') or gal.get('videos')):
        parser.error('New lists already contain content. Back them up first; use --replace only if intended.')
    old_perf_path, old_gal_path = old/'data/performances.json', old/'data/gallery.json'
    old_perf = read(old_perf_path) if old_perf_path.is_file() else None
    old_gal = read(old_gal_path) if old_gal_path.is_file() else None
    if old_perf is None and old_gal is None:
        parser.error('Neither legacy JSON file was found. Check the backup path.')
    if old_perf is not None and not isinstance(old_perf.get('performances'),list):
        parser.error('Legacy performances.json does not contain a performances list.')
    if old_gal is not None and not all(isinstance(old_gal.get(k,[]),list) for k in ('photos','videos')):
        parser.error('Legacy gallery.json has invalid lists.')
    warnings = []
    if old_perf is not None:
        concerts = []
        for entry in old_perf['performances']:
            if not isinstance(entry,dict):
                warnings.append('Skipped invalid performance entry.'); continue
            old_date = first(entry,'date'); date = normalize_date(old_date)
            if old_date and not date:
                warnings.append(f'Check date manually: {old_date} ({first(entry,"title")})')
            concerts.append({
                'title':first(entry,'title'), 'date':date, 'date_text':old_date if not date else '',
                'time':first(entry,'time'), 'location':first(entry,'location','venue','place','address'),
                'city':first(entry,'city','town'), 'country':first(entry,'country'), 'program':first(entry,'program'),
                'description':first(entry,'description','subtitle','excerpt'),
                'image':copy_image(first(entry,'image','imageUrl','photo','cover','thumbnail','poster'),old,warnings),
                'link':first(entry,'link')})
        perf['performances'] = concerts
        write(paths[0],perf)
        print(f'Imported {len(concerts)} performances.')
    else:
        warnings.append('No old performances.json; existing concert list left unchanged.')
    if old_gal is not None:
        gal['photos'] = list(dict.fromkeys(filter(None,(copy_image(x,old,warnings) for x in old_gal.get('photos',[]) if isinstance(x,str)))))
        gal['videos'] = [x.strip() for x in old_gal.get('videos',[]) if isinstance(x,str) and x.strip()]
        write(paths[1],gal)
        print(f'Imported {len(gal["photos"])} gallery photos and {len(gal["videos"])} video links.')
    else:
        warnings.append('No old gallery.json; existing gallery left unchanged.')
    for warning in warnings:
        print('WARNING:',warning)
    print('Original backup unchanged. Review imported content before publishing.')

if __name__ == '__main__':
    main()
