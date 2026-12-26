import { describe, expect, it } from 'vitest';
import { auditCodeSnippet } from '../src/core/auditor.js';

describe('Pinoox-First Compliance Auditor', () => {
  it('flags raw PHP, Laravel habits, cURL, raw uploads, PDO, and wrong Router portal', () => {
    const badPhp = `<?php
namespace App\\com_acme_shop\\Controller;

use Illuminate\\Database\\Eloquent\\Model;
use Pinoox\\Portal\\Router;
use Pinoox\\Portal\\Url;

Router::get('/products', [ProductController::class, 'index']);

class BadController {
    public function store() {
        $title = request()->input('title');
        $raw = $_POST['name'];
        $cfg = require __DIR__ . '/../../config/payment.config.php';
        $link = Url::get('products');
        move_uploaded_file($_FILES['file']['tmp_name'], '/storage/public/a.jpg');
        $ch = curl_init('https://api.example.com');
        $pdo = new \\PDO('mysql:host=localhost;dbname=test', 'root', '');
        header('Location: /login');
        echo json_encode(['ok' => true]);
    }
}
`;
    const res = auditCodeSnippet(badPhp, 'Controller/BadController.php');
    const ids = new Set(res.findings.map((f) => f.ruleId));

    expect(ids.has('PX-ROUTE-001')).toBe(true);
    expect(ids.has('PX-HTTP-001')).toBe(true);
    expect(ids.has('PX-HTTP-002')).toBe(true);
    expect(ids.has('PX-CFG-001')).toBe(true);
    expect(ids.has('PX-URL-001')).toBe(true);
    expect(ids.has('PX-FILE-001')).toBe(true);
    expect(ids.has('PX-FILE-004')).toBe(true);
    expect(ids.has('PX-OUTHTTP-001')).toBe(true);
    expect(ids.has('PX-DB-001')).toBe(true);
    expect(ids.has('PX-DB-002')).toBe(true);
    expect(ids.has('PX-HTTP-004')).toBe(true);
    expect(ids.has('PX-HTTP-006')).toBe(true);
  });

  it('passes clean idiomatic Pinoox 3.x code with zero findings', () => {
    const goodPhp = `<?php
namespace App\\com_acme_shop\\Controller;

use App\\com_acme_shop\\Model\\ProductModel;
use Pinoox\\Component\\Http\\Request;
use Pinoox\\Component\\Kernel\\Controller\\ApiController;
use Pinoox\\Portal\\File;
use Pinoox\\Portal\\Http;
use Pinoox\\Portal\\Date;

class ProductApiController extends ApiController
{
    public function store(Request $request)
    {
        $data = $this->validate(['title' => 'required|string|max:200']);
        $upload = File::upload($request->file('cover'))->to('covers')->public()->thumb(400, 400)->save();
        $ping = Http::get(config('webhook.url'));
        $item = ProductModel::create([...$data, 'cover_id' => $upload->id]);
        return $this->ok([
            'id' => $item->id,
            'cover' => file_url($item->cover_id),
            'created' => Date::display($item->created_at),
        ], status: 201);
    }
}
`;
    const res = auditCodeSnippet(goodPhp, 'Controller/ProductApiController.php');
    expect(res.findings).toHaveLength(0);
  });

  it('catches theme external CDN, hardcoded router base, and leading slash in auth.client.endpoints', () => {
    const twig = `<link href="https://fonts.googleapis.com/css2?family=Vazirmatn" rel="stylesheet">`;
    expect(auditCodeSnippet(twig, 'theme/site/main.twig').findings.some((f) => f.ruleId === 'PX-THEME-001')).toBe(true);

    const routerJs = `const router = createRouter({ history: createWebHistory('/panel'), routes: [] });`;
    expect(auditCodeSnippet(routerJs, 'theme/panel/src/router.js').findings.some((f) => f.ruleId === 'PX-THEME-002')).toBe(true);

    const appPhp = `<?php return ['package' => 'com_acme_app', 'auth' => ['client' => ['endpoints' => ['login' => '/auth/login']]]];`;
    expect(auditCodeSnippet(appPhp, 'app.php').findings.some((f) => f.ruleId === 'PX-ARCH-004')).toBe(true);
  });

  it('respects inline pinoox-ignore suppression comment', () => {
    const suppressed = `$ch = curl_init('https://example.com'); // pinoox-ignore: PX-OUTHTTP-001`;
    expect(auditCodeSnippet(suppressed, 'Service/Legacy.php').findings).toHaveLength(0);
  });
});
