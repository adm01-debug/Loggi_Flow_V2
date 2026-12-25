export VITE_SUPABASE_URL=https://jvfhclubfpxrtrrazrgr.supabase.co
export VITE_SUPABASE_PUBLISHABLE_KEY=$(grep "^SUPABASE_PUBLISHABLE_KEY=" "/home/joaquim_ataides/projetos/.00 - Credenciais/Loggi_Flow_V2.txt" | cut -d= -f2)
export SERVICE_KEY=$(grep "^SUPABASE_SECRET_KEY=" "/home/joaquim_ataides/projetos/.00 - Credenciais/Loggi_Flow_V2.txt" | cut -d= -f2)
export SUPABASE_ACCESS_TOKEN=$(grep "^Token Supabase:" "/home/joaquim_ataides/projetos/.00 - Credenciais/Loggi_Flow_V2.txt" | awk '{print $3}')
export SUPABASE_PROJECT_REF=jvfhclubfpxrtrrazrgr
export E2E_EMAIL=e2e@promobrindes.com.br
export CI=true
